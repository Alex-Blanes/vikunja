// Vikunja is a to-do list application to facilitate your life.
// Copyright 2018-present Vikunja and contributors. All rights reserved.
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

package routes

import (
	"testing"

	"code.vikunja.io/api/pkg/config"

	"github.com/stretchr/testify/assert"
)

func TestAPIBasePathFromPublicURL(t *testing.T) {
	tests := []struct {
		name      string
		publicURL string
		want      string
	}{
		{
			name:      "empty",
			publicURL: "",
			want:      "/",
		},
		{
			name:      "root at a host",
			publicURL: "http://192.168.1.60:3456/",
			want:      "/",
		},
		{
			name:      "root without trailing slash",
			publicURL: "https://vikunja.example.com",
			want:      "/",
		},
		{
			name:      "subpath",
			publicURL: "https://example.com/vikunja/",
			want:      "/vikunja/",
		},
		{
			name:      "subpath without trailing slash",
			publicURL: "https://example.com/vikunja",
			want:      "/vikunja/",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			config.ServicePublicURL.Set(tt.publicURL)
			assert.Equal(t, tt.want, apiBasePathFromPublicURL())
		})
	}
}
